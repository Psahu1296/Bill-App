import React, { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { login } from "../../https/index";
import { enqueueSnackbar } from "notistack";
import { useNavigate } from "react-router-dom";
import { setUser } from "../../redux/slices/userSlice";
import { useAppDispatch } from "../../redux/hooks";
import { Button, Field, inputClass } from "../ui";

const Login: React.FC = () => {
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const [formData, setFormData] = useState({ email: "", password: "" });

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    loginMutation.mutate(formData);
  };

  const loginMutation = useMutation({
    mutationFn: (reqData: { email: string; password: string }) => login(reqData),
    onSuccess: (res) => {
      const { data } = res;
      const { _id, name, email, phone, role } = data.data as {
        _id: string; name: string; email: string; phone: string; role: string;
      };
      dispatch(setUser({ _id, name, email, phone, role }));
      navigate("/");
    },
    onError: (error: { response?: { data?: { message?: string } } }) => {
      const message = error.response?.data?.message || "Login failed. Please try again.";
      enqueueSnackbar(message, { variant: "error" });
    },
  });

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <Field label="Email">
        <input type="email" name="email" autoComplete="username" value={formData.email} onChange={handleChange} className={inputClass} required />
      </Field>
      <Field label="Password">
        <input type="password" name="password" autoComplete="current-password" value={formData.password} onChange={handleChange} className={inputClass} required />
      </Field>
      <Button type="submit" variant="primary" size="lg" className="w-full" loading={loginMutation.isPending}>
        Sign in
      </Button>
    </form>
  );
};

export default Login;
